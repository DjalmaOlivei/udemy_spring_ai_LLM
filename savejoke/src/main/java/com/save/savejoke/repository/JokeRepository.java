package com.save.savejoke.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;

import com.save.savejoke.entity.Joke;

public interface JokeRepository extends JpaRepository<Joke, Long> {

    Slice<Joke> findAllBy(Pageable pageable);

    Joke save(Joke joke);
}
