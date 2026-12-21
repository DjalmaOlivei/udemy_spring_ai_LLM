package com.save.savejoke.service;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.save.savejoke.dto.JokeDTO;
import com.save.savejoke.entity.Joke;
import com.save.savejoke.repository.JokeRepository;

@Component
public class JokeService {

    private static final Logger LOG = LoggerFactory.getLogger(JokeService.class);

    private final JokeRepository jokeRepository;

    public JokeService(JokeRepository jokeRepository) {
        this.jokeRepository = jokeRepository;
    }

    public Slice<JokeDTO> feedJoke(int page, int size) {
        int safeSize = Math.min(size, 20); 

        Sort sort = Sort.by(
            Sort.Order.desc("date"),
            Sort.Order.desc("id")
        ); 
        
        Pageable pageable = PageRequest.of(page, safeSize, sort);

        return jokeRepository.findAllBy(pageable)
                .map(JokeDTO::fromEntity); 
    }

    public void clearDatabase() {
        jokeRepository.deleteAll();
    }

    public void deleteById(long id){
        jokeRepository.deleteById(id);
    }

    @RabbitListener(queues = "joke-queue")
    public void savejoke(JokeDTO joke){
        LOG.info("\nJoke recebido:\n{}\n", joke);
        jokeRepository.save(joke.fromDTO(joke));
    }

}
