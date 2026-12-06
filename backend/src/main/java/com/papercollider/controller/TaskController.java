package com.papercollider.controller;

import com.papercollider.extractor.LlmConfig;
import com.papercollider.task.AnalysisTask;
import com.papercollider.task.AnalysisTaskService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.util.StringUtils;

@RestController
@RequestMapping("/api")
public class TaskController {
    private final AnalysisTaskService tasks;
    private final LlmConfig config;

    public TaskController(AnalysisTaskService tasks, LlmConfig config) {
        this.tasks = tasks;
        this.config = config;
    }

    @PostMapping("/workspaces/{id}/analyze")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public AnalysisTaskService.Started analyze(@PathVariable long id, @RequestBody(required = false) AnalysisTaskService.Options options) {
        return tasks.start(id, options);
    }

    @GetMapping(value = "/tasks/{id}/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events(@PathVariable String id) { return tasks.events(id); }

    @GetMapping("/tasks/{id}")
    public AnalysisTask.State state(@PathVariable String id) { return tasks.state(id); }

    public record PublicConfig(String baseUrl, String model, boolean hasServerApiKey) {}

    @GetMapping("/llm/config")
    public PublicConfig config() { return new PublicConfig(config.baseUrl(), config.model(), StringUtils.hasText(config.apiKey())); }
}
