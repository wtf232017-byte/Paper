package com.papercollider.extractor;

import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import static org.springframework.util.StringUtils.hasText;

@ConfigurationProperties("papercollider.llm")
public record LlmConfig(String baseUrl, @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String apiKey, String model) {
    public LlmConfig {
        try {
            URI uri = URI.create(baseUrl);
            if (uri.getHost() == null || uri.getUserInfo() != null || uri.getQuery() != null || uri.getFragment() != null
                    || !("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))) {
                throw new IllegalArgumentException();
            }
            baseUrl = uri.normalize().toString().replaceFirst("/+$", "");
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "模型服务地址无效");
        }
    }

    public LlmConfig resolve(String url, String key, String modelOverride) {
        var selected = new LlmConfig(hasText(url) ? url.strip() : baseUrl, key,
                hasText(modelOverride) ? modelOverride.strip() : model);
        if (hasText(key)) return selected;
        // 服务器密钥只发送给管理员配置的服务地址。
        if (!selected.baseUrl.equals(baseUrl) || !hasText(apiKey)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请先配置模型 API Key，或选择离线模拟演练");
        }
        return new LlmConfig(baseUrl, apiKey, selected.model);
    }

    @Override public String toString() { return "LlmConfig"; }
}
