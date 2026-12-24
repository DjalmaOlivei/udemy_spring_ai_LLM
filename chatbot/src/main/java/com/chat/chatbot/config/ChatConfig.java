package com.chat.chatbot.config;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.session.EventFilter;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ChatConfig {


    @Bean
    public ChatClient chatClient(ChatClient.Builder builder, SessionService sessionService){
        return builder
                    .defaultSystem("you are a joke making professional consulting agent, you must be quick straghtfoword and dont create large responses , keep your answears within max 25 words")
                    .defaultAdvisors(SessionAdvisors.builder(sessionService)
                    .memory(memory -> memory.eventFilter(EventFilter.lastN(10)))
                    .build()
                )
                .build();

    }
}
