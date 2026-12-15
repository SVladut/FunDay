FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system quest && useradd --system --gid quest --no-create-home quest
COPY --from=build /workspace/target/funday-api-*.jar /app/app.jar
USER quest
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
