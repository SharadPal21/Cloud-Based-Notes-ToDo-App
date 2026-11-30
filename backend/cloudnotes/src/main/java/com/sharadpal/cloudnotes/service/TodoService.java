package com.sharadpal.cloudnotes.service;

import com.sharadpal.cloudnotes.entity.Todo;
import com.sharadpal.cloudnotes.entity.User;
import com.sharadpal.cloudnotes.repository.TodoRepository;
import com.sharadpal.cloudnotes.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class TodoService {

    private final TodoRepository todoRepository;
    private final UserRepository userRepository;

    public TodoService(TodoRepository todoRepository, UserRepository userRepository) {
        this.todoRepository = todoRepository;
        this.userRepository = userRepository;
    }

    public Todo createTodo(Todo todo, Long ownerId) {
        todo.setId(null);
        todo.setOwner(findOwner(ownerId));

        if (todo.getPriority() == null) {
            todo.setPriority(Todo.Priority.MEDIUM);
        }

        return todoRepository.save(todo);
    }

    @Transactional(readOnly = true)
    public List<Todo> getAllTodos(Long ownerId) {
        return todoRepository.findAllByOwner_IdOrderByCreatedAtDesc(ownerId);
    }

    @Transactional(readOnly = true)
    public Optional<Todo> getTodoById(Long id, Long ownerId) {
        return todoRepository.findByIdAndOwner_Id(id, ownerId);
    }

    public Optional<Todo> updateTodo(Long id, Todo updatedTodo, Long ownerId) {
        return todoRepository.findByIdAndOwner_Id(id, ownerId).map(todo -> {
            todo.setTitle(updatedTodo.getTitle());
            todo.setDescription(updatedTodo.getDescription());
            todo.setCompleted(updatedTodo.isCompleted());

            if (updatedTodo.getPriority() != null) {
                todo.setPriority(updatedTodo.getPriority());
            }

            todo.setDueDate(updatedTodo.getDueDate());
            return todoRepository.save(todo);
        });
    }

    public Optional<Todo> updateCompletion(Long id, boolean completed, Long ownerId) {
        return todoRepository.findByIdAndOwner_Id(id, ownerId).map(todo -> {
            todo.setCompleted(completed);
            return todoRepository.save(todo);
        });
    }

    public boolean deleteTodo(Long id, Long ownerId) {
        Optional<Todo> todo = todoRepository.findByIdAndOwner_Id(id, ownerId);
        if (todo.isEmpty()) {
            return false;
        }

        todoRepository.delete(todo.get());
        return true;
    }

    private User findOwner(Long ownerId) {
        return userRepository.findById(ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found"));
    }
}
