package app.funday.auth;

import app.funday.common.ApiProblem;
import app.funday.common.QuestProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.util.List;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
class SecurityConfig {
    static final String ISSUER = "funday-api";
    static final String WEB_HEADER = "X-Quest-Client";
    static final String REFRESH_HEADER = "X-Refresh-Token";

    @Bean Clock clock() { return Clock.systemUTC(); }

    @Bean PasswordEncoder passwordEncoder(QuestProperties props) {
        return new Argon2PasswordEncoder(16, 32, 1, props.argonMemory(), 2);
    }

    @Bean JwtEncoder jwtEncoder(QuestProperties props) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(props.signingKey()));
    }

    @Bean JwtDecoder jwtDecoder(QuestProperties props, SessionStore sessions) {
        var decoder = NimbusJwtDecoder.withSecretKey(new SecretKeySpec(props.signingKey(), "HmacSHA256"))
            .macAlgorithm(MacAlgorithm.HS256).build();
        var standard = JwtValidators.createDefaultWithIssuer(ISSUER);
        decoder.setJwtValidator(jwt -> {
            var validated = standard.validate(jwt);
            if (validated.hasErrors()) return validated;
            var sid = jwt.getClaimAsString("sid");
            if (jwt.getSubject() == null || sid == null || !sessions.active(jwt.getSubject(), sid)) {
                return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
            }
            return OAuth2TokenValidatorResult.success();
        });
        return decoder;
    }

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http, QuestProperties props, ObjectMapper json) throws Exception {
        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(props.corsOrigins());
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Content-Type", "Authorization", WEB_HEADER, REFRESH_HEADER));
        cors.setAllowCredentials(true);
        cors.setMaxAge(600L);
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/v1/**", cors);

        return http
            .cors(config -> config.configurationSource(source))
            // Only auth routes use cookies. Their required custom header and exact CORS origins block cross-site form posts.
            .csrf(config -> config.disable())
            .sessionManagement(config -> config.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .addFilterAfter(new OncePerRequestFilter() {
                @Override
                protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                    throws ServletException, IOException {
                    if ("POST".equals(request.getMethod()) && !"web".equals(request.getHeader(WEB_HEADER))) {
                        writeProblem(json, response, ApiProblem.forbidden());
                        return;
                    }
                    chain.doFilter(request, response);
                }
            }, CorsFilter.class)
            .authorizeHttpRequests(config -> config
                .requestMatchers(HttpMethod.GET, "/actuator/health", "/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/refresh",
                    "/api/v1/auth/forgot-password", "/api/v1/auth/reset-password", "/api/v1/auth/verify-email").permitAll()
                .requestMatchers("/api/v1/**").authenticated()
                .anyRequest().denyAll())
            .oauth2ResourceServer(config -> config.jwt(jwt -> {})
                .authenticationEntryPoint((request, response, error) -> writeProblem(json, response, ApiProblem.unauthorized()))
                .accessDeniedHandler((request, response, error) -> writeProblem(json, response, ApiProblem.forbidden())))
            .exceptionHandling(config -> config
                .authenticationEntryPoint((request, response, error) -> writeProblem(json, response, ApiProblem.unauthorized()))
                .accessDeniedHandler((request, response, error) -> writeProblem(json, response, ApiProblem.forbidden())))
            .build();
    }

    private static void writeProblem(ObjectMapper json, HttpServletResponse response, ApiProblem failure) throws IOException {
        var problem = failure.detail();
        response.setStatus(problem.getStatus());
        response.setContentType("application/problem+json");
        response.setHeader("Cache-Control", "no-store");
        json.writeValue(response.getOutputStream(), problem);
    }
}
