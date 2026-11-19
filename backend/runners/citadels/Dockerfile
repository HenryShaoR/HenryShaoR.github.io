FROM gradle:8.5-jdk17 AS builder
WORKDIR /build
COPY build.gradle ./
COPY src ./src
RUN gradle jar --no-daemon

FROM eclipse-temurin:17-jre
RUN useradd -m player && mkdir -p /app /game && chown -R player:player /game
COPY --from=builder /build/build/libs/citadels.jar /app/citadels.jar
USER player
WORKDIR /game
ENTRYPOINT ["java", "-Xmx128m", "-jar", "/app/citadels.jar"]
