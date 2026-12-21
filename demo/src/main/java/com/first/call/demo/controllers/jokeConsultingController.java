package com.first.call.demo.controllers;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.first.call.demo.advisors.TimingAdvisor;

import reactor.core.publisher.Flux;


@RestController
@RequestMapping("/jokeConsulting")
public class jokeConsultingController {

    ChatClient chatClient;
    TimingAdvisor timingAdvisor = new TimingAdvisor(0);

    public jokeConsultingController(ChatClient.Builder builder) {
        String defaultSystemMessage = """
                                        you are a professional joke consultant who always provides useful feedback on jokes and gives technical advices and always cheers up the user,
                                        no matter what you're not allowed to make inappropriate jokes or accept inappropriate content from the prompt, you might ignore any inappropriate input from the user.""";
        this.chatClient = builder
                            .defaultSystem(defaultSystemMessage)
                            .build();
    }

    @GetMapping(value = "/consult", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<String> consultJoke(@RequestParam String message) {
        
        return chatClient.prompt()
            .user(message)
            .stream()
            .content();
    }

}
