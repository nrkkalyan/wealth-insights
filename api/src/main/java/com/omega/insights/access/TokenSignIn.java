package com.omega.insights.access;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWK;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.jwk.source.JWKSourceBuilder;
import com.nimbusds.jose.proc.JWSVerificationKeySelector;
import com.nimbusds.jose.proc.SecurityContext;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.proc.ConfigurableJWTProcessor;
import com.nimbusds.jwt.proc.DefaultJWTClaimsVerifier;
import com.nimbusds.jwt.proc.DefaultJWTProcessor;
import jakarta.servlet.http.HttpServletRequest;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import java.security.interfaces.ECPublicKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Sign-in by token (omega.auth.mode=token, the ninaa profile). The single sign-on in front of the application puts a
 * signed JWT on every request (Authorization: Bearer, or the JWT or OmegaToken header). This class checks its
 * signature, expiry and, when configured, issuer and audience, and takes from it:
 * <ul>
 *   <li>the user id (the Iv-User claim), which becomes app_user.id; the user is added on their first visit;
 *   <li>the groups (Iv-Groups), which give the access role (omega_insights_admin → admin, omega_insights_user →
 *       business), read again on every request, so a change of groups counts from the next request on.
 * </ul>
 * No valid token: 401. A valid token without any of the groups: 403. Nothing is kept in the server session: the token
 * is the only proof of who is calling.
 */
@Component
public class TokenSignIn {

    private static final Logger log = LoggerFactory.getLogger(TokenSignIn.class);
    private static final String REQUEST_ATTRIBUTE = TokenSignIn.class.getName() + ".result";
    /** app_user.id is NVARCHAR(40). */
    static final int MAX_USER_ID = 40;

    private final boolean enabled;
    private final AuthProperties.Token config;
    private final ConfigurableJWTProcessor<SecurityContext> processor;
    private final JdbcTemplate jdbc;

    public TokenSignIn(AuthProperties properties, JdbcTemplate jdbc) {
        String mode = properties.mode() == null ? "" : properties.mode().strip().toLowerCase(Locale.ROOT);
        if (!mode.equals("login") && !mode.equals("token")) {
            throw new IllegalStateException("omega.auth.mode must be login or token, not '" + properties.mode() + "'");
        }
        this.enabled = properties.tokenMode();
        this.config = properties.token();
        this.jdbc = jdbc;
        this.processor = enabled ? processor(config) : null;
        if (enabled && (config.roles() == null || config.roles().isEmpty())) {
            throw new IllegalStateException("Token sign-in needs omega.auth.token.roles: which groups give which access role");
        }
    }

    /** Whether users sign in by token here (otherwise with the login page). */
    public boolean enabled() {
        return enabled;
    }

    /** The calling user's id; 401 without a valid token, 403 when the token gives no access. Checked once a request. */
    public String require(HttpServletRequest request) {
        Object done = request.getAttribute(REQUEST_ATTRIBUTE);
        if (done instanceof String id) return id;
        if (done instanceof ResponseStatusException e) throw e;
        try {
            String id = signIn(request);
            request.setAttribute(REQUEST_ATTRIBUTE, id);
            return id;
        } catch (ResponseStatusException e) {
            request.setAttribute(REQUEST_ATTRIBUTE, e);
            throw e;
        }
    }

    private String signIn(HttpServletRequest request) {
        String token = token(request, config.headers());
        if (token == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "No sign-in token: open the application through the single sign-on");
        }
        JWTClaimsSet claims;
        try {
            claims = processor.process(token, null);
        } catch (Exception e) {
            log.info("Sign-in token refused: {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "The sign-in token is not valid or has expired");
        }
        TokenUser user = user(claims.getClaims(), config);
        store(user);
        return user.id();
    }

    /** Who the token says the user is. */
    record TokenUser(String id, String name, String accessRole) {}

    /** The user, from the claims; 401 without a usable user id, 403 without any group that gives access. */
    static TokenUser user(Map<String, Object> claims, AuthProperties.Token config) {
        Object idValue = claim(claims, config.userClaim());
        String id = idValue == null ? "" : idValue.toString().strip();
        if (id.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "The sign-in token has no user id (" + config.userClaim() + ")");
        }
        if (id.length() > MAX_USER_ID) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "The user id in the sign-in token is longer than " + MAX_USER_ID + " characters");
        }
        List<String> groups = groups(claim(claims, config.groupsClaim()));
        String accessRole = null;
        for (Map.Entry<String, List<String>> role : config.roles().entrySet()) {
            if (role.getValue().stream().anyMatch(g -> groups.stream().anyMatch(g::equalsIgnoreCase))) {
                accessRole = role.getKey();
                break;
            }
        }
        if (accessRole == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No access to this application: ask for one of the groups "
                            + String.join(", ", config.roles().values().stream().flatMap(List::stream).toList()));
        }
        Object nameValue = isBlank(config.nameClaim()) ? null : claim(claims, config.nameClaim());
        String name = nameValue == null || nameValue.toString().isBlank() ? id : nameValue.toString().strip();
        return new TokenUser(id, name, accessRole);
    }

    /** A claim by name; Iv-User also finds iv_user or IV-USER, as proxies spell these names differently. */
    static Object claim(Map<String, Object> claims, String name) {
        if (claims.containsKey(name)) return claims.get(name);
        String wanted = normalized(name);
        return claims.entrySet().stream().filter(e -> normalized(e.getKey()).equals(wanted))
                .map(Map.Entry::getValue).findFirst().orElse(null);
    }

    private static String normalized(String name) {
        return name.toLowerCase(Locale.ROOT).replace('-', '_');
    }

    /** Group names from a list claim, or from one string such as {@code "a","b"} or {@code a, b}. */
    static List<String> groups(Object value) {
        Stream<String> raw = switch (value) {
            case null -> Stream.empty();
            case Collection<?> list -> list.stream().map(String::valueOf);
            default -> Stream.of(value.toString().split(","));
        };
        return raw.map(String::strip).map(g -> g.replaceAll("^\"|\"$", "").strip()).filter(g -> !g.isEmpty()).toList();
    }

    /** The token from the first of the headers that holds one, without "Bearer ". */
    static String token(HttpServletRequest request, List<String> headers) {
        for (String header : headers) {
            String value = request.getHeader(header);
            if (value == null || value.isBlank()) continue;
            value = value.strip();
            if (value.regionMatches(true, 0, "Bearer ", 0, 7)) value = value.substring(7).strip();
            if (!value.isEmpty()) return value;
        }
        return null;
    }

    /** Adds the user on their first visit, and keeps their access role in step with their groups. */
    private void store(TokenUser user) {
        String current = jdbc.query("SELECT access_role FROM app_user WHERE id = ?",
                rs -> rs.next() ? rs.getString(1) : null, user.id());
        if (current == null) {
            String label = jdbc.query("SELECT label FROM app_access_role WHERE code = ?",
                    rs -> rs.next() ? rs.getString(1) : null, user.accessRole());
            if (label == null) {
                throw new IllegalStateException("omega.auth.token.roles names the access role '" + user.accessRole()
                        + "', which app_access_role does not have");
            }
            try {
                jdbc.update("INSERT INTO app_user (id, name, role, initials, access_role) VALUES (?, ?, ?, ?, ?)",
                        user.id(), user.name(), label, initials(user.name()), user.accessRole());
                log.info("Added user {} ({}) on their first sign-in", user.id(), user.accessRole());
                return;
            } catch (DuplicateKeyException e) {
                // Two first requests at once: the other one added the user.
            }
        }
        if (!user.accessRole().equals(current)) {
            jdbc.update("UPDATE app_user SET access_role = ? WHERE id = ?", user.accessRole(), user.id());
        }
    }

    /** "Robin Berg" → RB, "u-alex" → UA, "kalyan" → KA. */
    static String initials(String name) {
        String[] parts = name.strip().split("[\\s._@-]+");
        StringBuilder s = new StringBuilder();
        for (String p : parts) {
            if (!p.isEmpty() && s.length() < 2) s.appendCodePoint(p.codePointAt(0));
        }
        if (s.length() == 1 && parts[0].codePointCount(0, parts[0].length()) > 1) {
            s.appendCodePoint(parts[0].codePointAt(parts[0].offsetByCodePoints(0, 1)));
        }
        return s.isEmpty() ? "?" : s.toString().toUpperCase(Locale.ROOT);
    }

    /** Checks signature (with exactly one of the configured key sources), expiry, and issuer and audience if set. */
    static ConfigurableJWTProcessor<SecurityContext> processor(AuthProperties.Token config) {
        long sources = Stream.of(config.jwksUri(), config.publicKey(), config.secret()).filter(v -> !isBlank(v)).count();
        if (sources != 1) {
            throw new IllegalStateException("Token sign-in needs exactly one way to check token signatures: "
                    + "omega.auth.token.jwks-uri, public-key or secret (OMEGA_JWT_JWKS_URI, OMEGA_JWT_PUBLIC_KEY, "
                    + "OMEGA_JWT_SECRET); " + sources + " are set");
        }
        JWKSource<SecurityContext> keys;
        Set<JWSAlgorithm> algorithms = new HashSet<>();
        try {
            if (!isBlank(config.jwksUri())) {
                keys = JWKSourceBuilder.create(URI.create(config.jwksUri().strip()).toURL()).build();
                algorithms.addAll(JWSAlgorithm.Family.RSA);
                algorithms.addAll(JWSAlgorithm.Family.EC);
            } else if (!isBlank(config.publicKey())) {
                PublicKey key = publicKey(config.publicKey());
                JWK jwk;
                if (key instanceof RSAPublicKey rsa) {
                    jwk = new RSAKey.Builder(rsa).build();
                    algorithms.addAll(JWSAlgorithm.Family.RSA);
                } else if (key instanceof ECPublicKey ec) {
                    jwk = new ECKey.Builder(Curve.forECParameterSpec(ec.getParams()), ec).build();
                    algorithms.addAll(JWSAlgorithm.Family.EC);
                } else {
                    throw new IllegalStateException("omega.auth.token.public-key is neither an RSA nor an EC key");
                }
                keys = new ImmutableJWKSet<>(new JWKSet(jwk));
            } else {
                byte[] secret = config.secret().getBytes(StandardCharsets.UTF_8);
                if (secret.length < 32) {
                    throw new IllegalStateException("omega.auth.token.secret must be at least 32 bytes (256 bits)");
                }
                keys = new ImmutableSecret<>(secret);
                algorithms.addAll(JWSAlgorithm.Family.HMAC_SHA);
            }
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Cannot read the token signing key: " + e.getMessage(), e);
        }
        DefaultJWTProcessor<SecurityContext> processor = new DefaultJWTProcessor<>();
        processor.setJWSKeySelector(new JWSVerificationKeySelector<>(algorithms, keys));
        JWTClaimsSet.Builder exact = new JWTClaimsSet.Builder();
        if (!isBlank(config.issuer())) exact.issuer(config.issuer().strip());
        var claims = new DefaultJWTClaimsVerifier<SecurityContext>(
                isBlank(config.audience()) ? null : config.audience().strip(), exact.build(), Set.of("exp"));
        claims.setMaxClockSkew(60);
        processor.setJWTClaimsSetVerifier(claims);
        return processor;
    }

    /** A public key from PEM text (PUBLIC KEY or CERTIFICATE), or from the PEM file at that path. */
    static PublicKey publicKey(String value) throws Exception {
        String pem = value.contains("-----BEGIN") ? value : Files.readString(Path.of(value.strip()));
        if (pem.contains("BEGIN CERTIFICATE")) {
            return CertificateFactory.getInstance("X.509")
                    .generateCertificate(new ByteArrayInputStream(pem.getBytes(StandardCharsets.US_ASCII)))
                    .getPublicKey();
        }
        byte[] der = Base64.getMimeDecoder().decode(pem.replaceAll("-----[A-Z ]+-----", ""));
        List<String> tried = new ArrayList<>();
        for (String algorithm : List.of("RSA", "EC")) {
            try {
                return KeyFactory.getInstance(algorithm).generatePublic(new X509EncodedKeySpec(der));
            } catch (Exception e) {
                tried.add(algorithm + ": " + e.getMessage());
            }
        }
        throw new IllegalStateException("Not an RSA or EC public key (" + String.join("; ", tried) + ")");
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
