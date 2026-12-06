package com.papercollider.task;

import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import java.io.IOException;
import java.util.*;

public final class AnalysisTask {
    public record Event(int id, String stage, String message, int acceptedCount, int rejectedCount, int tensionCount) {}
    public record State(String taskId, long workspaceId, String status, String stage, List<Event> events,
                        int acceptedCount, int rejectedCount, int tensionCount, String error) {}

    private final String id = UUID.randomUUID().toString();
    private final long workspaceId;
    private final List<Event> history = new ArrayList<>();
    private final List<SseEmitter> subscribers = new ArrayList<>();
    private String status = "RUNNING";

    AnalysisTask(long workspaceId) { this.workspaceId = workspaceId; }
    String id() { return id; }

    synchronized void publish(String stage, String message, int accepted, int rejected, int tensions) {
        Event event = new Event(history.size() + 1, stage, message, accepted, rejected, tensions);
        history.add(event);
        boolean terminal = stage.equals("COMPLETED") || stage.equals("FAILED");
        if (terminal) status = stage;
        for (var emitter : List.copyOf(subscribers)) {
            if (!send(emitter, event)) subscribers.remove(emitter);
            else if (terminal) emitter.complete();
        }
        if (terminal) subscribers.clear();
    }

    synchronized SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        emitter.onCompletion(() -> remove(emitter));
        emitter.onTimeout(() -> remove(emitter));
        emitter.onError(ex -> remove(emitter));
        for (Event event : history) if (!send(emitter, event)) return emitter;
        if (status.equals("RUNNING")) subscribers.add(emitter);
        else emitter.complete();
        return emitter;
    }

    private synchronized void remove(SseEmitter emitter) { subscribers.remove(emitter); }

    private boolean send(SseEmitter emitter, Event event) {
        try {
            emitter.send(SseEmitter.event().id(String.valueOf(event.id())).data(event));
            return true;
        } catch (IOException | IllegalStateException ex) {
            return false;
        }
    }

    synchronized State state() {
        var last = history.get(history.size() - 1);
        return new State(id, workspaceId, status, last.stage(), List.copyOf(history), last.acceptedCount(),
                last.rejectedCount(), last.tensionCount(), status.equals("FAILED") ? last.message() : null);
    }
}
