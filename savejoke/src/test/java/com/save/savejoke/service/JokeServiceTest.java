package com.save.savejoke.service;

import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.save.savejoke.repository.JokeRepository;

@ExtendWith(MockitoExtension.class)
class JokeServiceTest {

    @Mock
    private JokeRepository jokeRepository;

    @InjectMocks
    private JokeService jokeService;

    @Test
    void clearDatabaseShouldDeleteAllJokes() {
        jokeService.clearDatabase();

        verify(jokeRepository).deleteAll();
    }
}
