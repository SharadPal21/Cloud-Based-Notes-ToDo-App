package com.sharadpal.cloudnotes.repository;

import com.sharadpal.cloudnotes.entity.Note;
import com.sharadpal.cloudnotes.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface NoteRepository extends JpaRepository<Note, Long> {

    List<Note> findAllByOwner_IdOrderByCreatedAtDesc(Long ownerId);

    Optional<Note> findByIdAndOwner_Id(Long id, Long ownerId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Note n set n.owner = :owner where n.owner is null")
    int assignUnownedNotesTo(@Param("owner") User owner);
}
