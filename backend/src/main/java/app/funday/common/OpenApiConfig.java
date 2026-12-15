package app.funday.common;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.Parameter;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import java.util.List;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class OpenApiConfig {
    private static final Set<String> PUBLIC = Set.of("register", "login", "refresh", "verify-email", "forgot-password", "reset-password");

    @Bean OpenAPI questApi() {
        return new OpenAPI().info(new Info().title("FunDay API").version("v1"))
            .servers(List.of(new Server().url("/")))
            .components(new Components().addSecuritySchemes("accessToken",
                new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")));
    }

    @Bean OpenApiCustomizer securityOperations() {
        return api -> api.getPaths().forEach((path, item) -> item.readOperationsMap().forEach((method, operation) -> {
            if (!path.startsWith("/api/v1/auth/") || !PUBLIC.contains(path.substring("/api/v1/auth/".length()))) {
                operation.addSecurityItem(new SecurityRequirement().addList("accessToken"));
            }
            if (method == PathItem.HttpMethod.POST) {
                operation.addParametersItem(new Parameter().name("X-Quest-Client").in("header").required(true)
                    .schema(new StringSchema()._default("web")));
            }
        }));
    }
}
