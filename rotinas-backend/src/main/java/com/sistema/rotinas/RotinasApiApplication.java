package com.sistema.rotinas;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@EnableAsync
@SpringBootApplication
public class RotinasApiApplication {

    public static void main(String[] args) {
        SpringApplication.run(RotinasApiApplication.class, args);
    }
}
