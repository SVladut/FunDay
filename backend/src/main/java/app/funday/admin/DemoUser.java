package app.funday.admin;

import app.funday.auth.AuthenticationService;
import app.funday.common.QuestProperties;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration
@Profile("dev")
class DemoUser {
    @Bean ApplicationRunner seedDemo(AuthenticationService auth, QuestProperties props) {
        return args -> {
            if (!props.demoEmail().isBlank() && !props.demoPassword().isBlank()) {
                auth.register(props.demoEmail().strip().toLowerCase(java.util.Locale.ROOT), props.demoPassword(), true);
            }
        };
    }
}
