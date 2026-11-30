package com.sharadpal.cloudnotes.repository;

import com.sharadpal.cloudnotes.entity.Todo;
import com.sharadpal.cloudnotes.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TodoRepository extends JpaRepository<Todo, Long> {

    List<Todo> findAllByOwner_IdOrderByCreatedAtDesc(Long ownerId);

    Optional<Todo> findByIdAndOwner_Id(Long id, Long ownerId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Todo t set t.owner = :owner where t.owner is null")
    int assignUnownedTodosTo(@Param("owner") User owner);
}
