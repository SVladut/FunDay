package app.funday;

import app.funday.common.QuestProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(QuestProperties.class)
public class QuestApplication {
    public static void main(String[] args) {
        SpringApplication.run(QuestApplication.class, args);
    }
}
