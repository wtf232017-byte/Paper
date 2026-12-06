package com.papercollider;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

@SpringBootApplication
public class PaperColliderApplication {
    public static void main(String[] args) throws IOException {
        Files.createDirectories(Path.of("data"));
        Files.createDirectories(Path.of("uploads"));
        SpringApplication.run(PaperColliderApplication.class, args);
    }
}
