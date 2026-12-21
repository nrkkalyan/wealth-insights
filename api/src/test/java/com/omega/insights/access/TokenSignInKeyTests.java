package com.omega.insights.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.JWSSigner;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPrivateKey;
import java.security.spec.ECGenParameterSpec;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The parts of token sign-in that need no application: keys, claims, groups, initials. */
class TokenSignInKeyTests {

    @Test
    void checksRsaAndEcTokensWithAPemPublicKeyGivenAsTextOrFile(@TempDir Path dir) throws Exception {
        KeyPairGenerator rsa = KeyPairGenerator.getInstance("RSA");
        rsa.initialize(2048);
        KeyPair rsaKeys = rsa.generateKeyPair();
        var processor = TokenSignIn.processor(config(pem(rsaKeys), null));
        String token = token(new RSASSASigner(rsaKeys.getPrivate()), JWSAlgorithm.RS256);
        assertThat(processor.process(token, null).getClaim("Iv-User")).isEqualTo("u-key");

        KeyPairGenerator ec = KeyPairGenerator.getInstance("EC");
        ec.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair ecKeys = ec.generateKeyPair();
        Path file = dir.resolve("sso.pem");
        Files.writeString(file, pem(ecKeys));
        var fromFile = TokenSignIn.processor(config(file.toString(), null));
        String ecToken = token(new ECDSASigner((ECPrivateKey) ecKeys.getPrivate()), JWSAlgorithm.ES256);
        assertThat(fromFile.process(ecToken, null).getClaim("Iv-User")).isEqualTo("u-key");

        // A token signed with another key is refused.
        assertThatThrownBy(() -> fromFile.process(token, null)).isInstanceOf(Exception.class);
    }

    @Test
    void needsExactlyOneSigningKey() {
        assertThatThrownBy(() -> TokenSignIn.processor(config(null, null)))
                .hasMessageContaining("exactly one way");
        assertThatThrownBy(() -> TokenSignIn.processor(config("x", "a-test-secret-of-at-least-32-bytes-0123")))
                .hasMessageContaining("exactly one way");
        assertThatThrownBy(() -> TokenSignIn.processor(config(null, "too-short")))
                .hasMessageContaining("at least 32 bytes");
    }

    @Test
    void readsGroupsClaimsAndInitials() {
        assertThat(TokenSignIn.groups(List.of("a", " b "))).containsExactly("a", "b");
        assertThat(TokenSignIn.groups("\"omega_insights_user\",\"staff\"")).containsExactly("omega_insights_user", "staff");
        assertThat(TokenSignIn.groups("omega_insights_admin, staff")).containsExactly("omega_insights_admin", "staff");
        assertThat(TokenSignIn.groups(null)).isEmpty();

        assertThat(TokenSignIn.claim(Map.of("iv_user", "x"), "Iv-User")).isEqualTo("x");
        assertThat(TokenSignIn.claim(Map.of("IV-GROUPS", "g"), "Iv-Groups")).isEqualTo("g");
        assertThat(TokenSignIn.claim(Map.of("other", "g"), "Iv-Groups")).isNull();

        assertThat(TokenSignIn.initials("Robin Berg")).isEqualTo("RB");
        assertThat(TokenSignIn.initials("u-alex")).isEqualTo("UA");
        assertThat(TokenSignIn.initials("kalyan")).isEqualTo("KA");
        assertThat(TokenSignIn.initials("Åsa Öberg")).isEqualTo("ÅÖ");
    }

    private static AuthProperties.Token config(String publicKey, String secret) {
        return new AuthProperties.Token(List.of("Authorization"), "Iv-User", "Iv-Groups", null,
                Map.of("business", List.of("omega_insights_user")), null, publicKey, secret, null, null);
    }

    private static String pem(KeyPair keys) {
        return "-----BEGIN PUBLIC KEY-----\n"
                + Base64.getMimeEncoder(64, "\n".getBytes()).encodeToString(keys.getPublic().getEncoded())
                + "\n-----END PUBLIC KEY-----\n";
    }

    private static String token(JWSSigner signer, JWSAlgorithm algorithm) throws Exception {
        SignedJWT jwt = new SignedJWT(new JWSHeader(algorithm), new JWTClaimsSet.Builder()
                .claim("Iv-User", "u-key").expirationTime(Date.from(Instant.now().plusSeconds(300))).build());
        jwt.sign(signer);
        return jwt.serialize();
    }
}
