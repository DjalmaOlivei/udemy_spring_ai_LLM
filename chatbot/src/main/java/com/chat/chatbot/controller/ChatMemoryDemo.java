package com.chat.chatbot.controller;

import java.util.List;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.SimpleLoggerAdvisor;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.chat.chatbot.dto.MensagemDTO;
import com.chat.chatbot.service.ChatService;

@RestController
@RequestMapping("/chat")
public class ChatMemoryDemo {

    private final ChatClient chatClient;
    private final ChatService chatService;

    SimpleLoggerAdvisor loggerAdvisor = SimpleLoggerAdvisor.builder()
            .requestToString(request -> "Request: " + request.prompt().getContents().toString())
            .responseToString(response -> "Response: " + response.getResult().getOutput().getText().toString())
            .order(2)
            .build();

    public ChatMemoryDemo(ChatClient chatClient, ChatService chatService){
        this.chatClient = chatClient;
        this.chatService = chatService;
    }

    public record ChatRequest(String sessionId, String message){}

    @PostMapping("/sendmessage")
    @Transactional
    public String conversar(@RequestBody ChatRequest request) {
        return chatClient.prompt()
            .user(request.message())
            .advisors(loggerAdvisor)
            .advisors(SessionAdvisors.session(request.sessionId()))
            .call()
            .content();
    }

    @DeleteMapping(path = "/delete")
    public boolean deleteSession(@RequestParam String id){
        return chatService.deletarConversa(id);
    }

    // 2. Listar todos os IDs de conversas para o frontend
    @GetMapping("/sessoes")
    public List<String> listarConversas() {
        return chatService.listarIdsConversas();
    }

    // 3. Buscar o slice das 10 últimas mensagens de uma conversa
    @GetMapping("/sessoes/{sessionId}/mensagens")
    public List<MensagemDTO> listarUltimasMensagens(@PathVariable String sessionId) {
        return chatService.buscarUltimasMensagens(sessionId, 10);
    }
}


