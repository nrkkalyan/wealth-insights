package com.omega.insights.access;

import java.util.List;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * How users sign in (omega.auth).
 *
 * <ul>
 *   <li>{@code mode: login} (the default): the login page, a user id, a server session ({@link SessionController}).
 *   <li>{@code mode: token}: every request carries a signed JWT, put there by the single sign-on in front of the
 *       application; the user and their access role come from it ({@link TokenSignIn}). The ninaa profile.
 * </ul>
 *
 * @param mode      login or token
 * @param logoutUrl where Sign out sends the browser in token mode (the single sign-on's logout); empty: no Sign out
 * @param token     how tokens are read and checked in token mode
 */
@ConfigurationProperties("omega.auth")
public record AuthProperties(@DefaultValue("login") String mode, String logoutUrl, @DefaultValue Token token) {

    public boolean tokenMode() {
        return "token".equalsIgnoreCase(mode);
    }

    /**
     * @param headers     the request headers that may hold the token, tried in this order; "Bearer " before it is
     *                    taken off
     * @param userClaim   the claim holding the user id (app_user.id)
     * @param groupsClaim the claim holding the user's groups: a list, or one string of comma-separated names
     * @param nameClaim   the claim holding the user's display name; empty: the user id is shown
     * @param roles       access role (app_access_role.code) → the groups that give it. A user with groups for several
     *                    roles gets the first one listed; a user with none of the groups has no access (403).
     * @param jwksUri     where the signing keys are published (JWKS); one of jwksUri, publicKey, secret is set
     * @param publicKey   the signing public key or certificate, as PEM text or the path of a PEM file (RS*, ES* tokens)
     * @param secret      the shared secret of HS256/384/512 tokens, at least 32 characters
     * @param issuer      the token's iss must be this; empty: not checked
     * @param audience    the token's aud must hold this; empty: not checked
     */
    public record Token(
            @DefaultValue({"Authorization", "JWT", "OmegaToken"}) List<String> headers,
            @DefaultValue("Iv-User") String userClaim,
            @DefaultValue("Iv-Groups") String groupsClaim,
            String nameClaim,
            Map<String, List<String>> roles,
            String jwksUri,
            String publicKey,
            String secret,
            String issuer,
            String audience) {
    }
}
