package com.sharadpal.cloudnotes.controller;

import com.sharadpal.cloudnotes.dto.NoteResponse;
import com.sharadpal.cloudnotes.entity.Note;
import com.sharadpal.cloudnotes.service.NoteService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/notes")
public class NoteController {

    private final NoteService noteService;

    public NoteController(NoteService noteService) {
        this.noteService = noteService;
    }

    @PostMapping
    public ResponseEntity<NoteResponse> createNote(
            @Valid @RequestBody Note note,
            @AuthenticationPrincipal Jwt jwt) {
        Note savedNote = noteService.createNote(note, currentUserId(jwt));
        return ResponseEntity.status(HttpStatus.CREATED).body(NoteResponse.from(savedNote));
    }

    @GetMapping
    public ResponseEntity<List<NoteResponse>> getAllNotes(@AuthenticationPrincipal Jwt jwt) {
        List<NoteResponse> notes = noteService.getAllNotes(currentUserId(jwt))
                .stream()
                .map(NoteResponse::from)
                .toList();
        return ResponseEntity.ok(notes);
    }

    @GetMapping("/{id}")
    public ResponseEntity<NoteResponse> getNoteById(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        Optional<Note> note = noteService.getNoteById(id, currentUserId(jwt));
        return note.map(value -> ResponseEntity.ok(NoteResponse.from(value)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<NoteResponse> updateNote(
            @PathVariable Long id,
            @Valid @RequestBody Note updatedNote,
            @AuthenticationPrincipal Jwt jwt) {
        Optional<Note> note = noteService.updateNote(id, updatedNote, currentUserId(jwt));
        return note.map(value -> ResponseEntity.ok(NoteResponse.from(value)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteNote(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        if (noteService.deleteNote(id, currentUserId(jwt))) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }

    private Long currentUserId(Jwt jwt) {
        Object value = jwt.getClaims().get("userId");
        if (!(value instanceof Number userId)) {
            throw new IllegalStateException("Authenticated token does not contain a user id");
        }
        return userId.longValue();
    }
}
