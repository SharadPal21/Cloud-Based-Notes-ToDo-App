package com.sharadpal.cloudnotes.controller;

import com.sharadpal.cloudnotes.dto.TodoResponse;
import com.sharadpal.cloudnotes.entity.Todo;
import com.sharadpal.cloudnotes.service.TodoService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/todos")
public class TodoController {

    private final TodoService todoService;

    public TodoController(TodoService todoService) {
        this.todoService = todoService;
    }

    @PostMapping
    public ResponseEntity<TodoResponse> createTodo(
            @Valid @RequestBody Todo todo,
            @AuthenticationPrincipal Jwt jwt) {
        Todo savedTodo = todoService.createTodo(todo, currentUserId(jwt));
        return ResponseEntity.status(HttpStatus.CREATED).body(TodoResponse.from(savedTodo));
    }

    @GetMapping
    public ResponseEntity<List<TodoResponse>> getAllTodos(@AuthenticationPrincipal Jwt jwt) {
        List<TodoResponse> todos = todoService.getAllTodos(currentUserId(jwt))
                .stream()
                .map(TodoResponse::from)
                .toList();
        return ResponseEntity.ok(todos);
    }

    @GetMapping("/{id}")
    public ResponseEntity<TodoResponse> getTodoById(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        Optional<Todo> todo = todoService.getTodoById(id, currentUserId(jwt));
        return todo.map(value -> ResponseEntity.ok(TodoResponse.from(value)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<TodoResponse> updateTodo(
            @PathVariable Long id,
            @Valid @RequestBody Todo updatedTodo,
            @AuthenticationPrincipal Jwt jwt) {
        Optional<Todo> todo = todoService.updateTodo(id, updatedTodo, currentUserId(jwt));
        return todo.map(value -> ResponseEntity.ok(TodoResponse.from(value)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/completion")
    public ResponseEntity<TodoResponse> updateCompletion(
            @PathVariable Long id,
            @RequestParam boolean completed,
            @AuthenticationPrincipal Jwt jwt) {
        Optional<Todo> todo = todoService.updateCompletion(id, completed, currentUserId(jwt));
        return todo.map(value -> ResponseEntity.ok(TodoResponse.from(value)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTodo(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt) {
        if (todoService.deleteTodo(id, currentUserId(jwt))) {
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
