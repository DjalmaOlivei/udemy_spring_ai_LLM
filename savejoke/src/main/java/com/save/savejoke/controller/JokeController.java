package com.save.savejoke.controller;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PathVariable;

import org.springframework.data.domain.Slice;

import com.save.savejoke.service.JokeService;
import com.save.savejoke.dto.JokeDTO;

@RestController
@RequestMapping("/jokes")
public class JokeController {

    private final JokeService jokeService;

    public JokeController(JokeService jokeService){
        this.jokeService = jokeService;
    }

    @DeleteMapping("/clear-data-base")
    public void clearDB(){
        jokeService.clearDatabase();
    }

    @DeleteMapping("/{id}")
    public void deleteById(@PathVariable Long id){
        jokeService.deleteById(id);
    }

    @GetMapping
    public Slice<JokeDTO> feedJokes(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size
    ){
        return jokeService.feedJoke(page, size);
    }
}
