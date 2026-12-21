package com.save.savejoke.dto;

import java.time.LocalDateTime;

import com.save.savejoke.entity.Joke;

public record JokeDTO(

    Long id,
    String title,
    String content,
    String rating,
    LocalDateTime date

) {
    public static JokeDTO fromEntity(Joke joke){
        return new JokeDTO (
            joke.getId(),
            joke.getTitle(),
            joke.getContent(),
            joke.getRating(),
            joke.getDate()
        );
    }

    public static Joke fromDTO(JokeDTO joke){
        if (joke == null) {
            return null;
        }
        return new Joke(joke.title(), joke.content(), LocalDateTime.now(), joke.rating());
        
    }
}
