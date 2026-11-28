
package com.sharadpal.cloudnotes.service;

import com.sharadpal.cloudnotes.entity.Todo;
import com.sharadpal.cloudnotes.repository.TodoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class TodoService {

    private final TodoRepository todoRepository;

    public TodoService(TodoRepository todoRepository) {
        this.todoRepository = todoRepository;
    }

    public Todo createTodo(Todo todo) {
        todo.setId(null);

        if (todo.getPriority() == null) {
            todo.setPriority(Todo.Priority.MEDIUM);
        }

        return todoRepository.save(todo);
    }

    @Transactional(readOnly = true)
    public List<Todo> getAllTodos() {
        return todoRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Optional<Todo> getTodoById(Long id) {
        return todoRepository.findById(id);
    }

    public Optional<Todo> updateTodo(Long id, Todo updatedTodo) {
        return todoRepository.findById(id).map(todo -> {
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

    public Optional<Todo> updateCompletion(Long id, boolean completed) {
        return todoRepository.findById(id).map(todo -> {
            todo.setCompleted(completed);
            return todoRepository.save(todo);
        });
    }

    public boolean deleteTodo(Long id) {
        if (!todoRepository.existsById(id)) {
            return false;
        }

        todoRepository.deleteById(id);
        return true;
    }
}
