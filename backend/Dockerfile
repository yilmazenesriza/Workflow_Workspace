FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn -q -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/target/workflow-backend-0.1.0.jar app.jar
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=40s --retries=18 \
  CMD curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/api/auth/me | grep -qE "401|200"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
