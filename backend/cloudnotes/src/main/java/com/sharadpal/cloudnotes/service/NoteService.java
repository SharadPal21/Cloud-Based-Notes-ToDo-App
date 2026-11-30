package com.sharadpal.cloudnotes.service;

import com.sharadpal.cloudnotes.entity.Note;
import com.sharadpal.cloudnotes.entity.User;
import com.sharadpal.cloudnotes.repository.NoteRepository;
import com.sharadpal.cloudnotes.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class NoteService {

    private final NoteRepository noteRepository;
    private final UserRepository userRepository;

    public NoteService(NoteRepository noteRepository, UserRepository userRepository) {
        this.noteRepository = noteRepository;
        this.userRepository = userRepository;
    }

    public Note createNote(Note note, Long ownerId) {
        note.setId(null);
        note.setOwner(findOwner(ownerId));
        return noteRepository.save(note);
    }

    @Transactional(readOnly = true)
    public List<Note> getAllNotes(Long ownerId) {
        return noteRepository.findAllByOwner_IdOrderByCreatedAtDesc(ownerId);
    }

    @Transactional(readOnly = true)
    public Optional<Note> getNoteById(Long id, Long ownerId) {
        return noteRepository.findByIdAndOwner_Id(id, ownerId);
    }

    public Optional<Note> updateNote(Long id, Note updatedNote, Long ownerId) {
        return noteRepository.findByIdAndOwner_Id(id, ownerId).map(note -> {
            note.setTitle(updatedNote.getTitle());
            note.setContent(updatedNote.getContent());
            return noteRepository.save(note);
        });
    }

    public boolean deleteNote(Long id, Long ownerId) {
        Optional<Note> note = noteRepository.findByIdAndOwner_Id(id, ownerId);
        if (note.isEmpty()) {
            return false;
        }

        noteRepository.delete(note.get());
        return true;
    }

    private User findOwner(Long ownerId) {
        return userRepository.findById(ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found"));
    }
}
