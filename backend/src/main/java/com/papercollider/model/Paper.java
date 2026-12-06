package com.papercollider.model;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;

@TableName("papers")
public class Paper {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long workspaceId;
    private String title;
    private String authors;
    private Integer year;
    private String summary;
    private String fileName;
    private String storedPath;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    @JsonIgnore
    public String getStoredPath() { return storedPath; }
    public void setStoredPath(String storedPath) { this.storedPath = storedPath; }

    @JsonProperty(value = "hasPdf", access = JsonProperty.Access.READ_ONLY)
    public boolean hasPdf() { return storedPath != null; }

    public Paper() {
    }

    public Paper(Long workspaceId, String title, String authors, Integer year, String summary) {
        this.workspaceId = workspaceId;
        this.title = title;
        this.authors = authors;
        this.year = year;
        this.summary = summary;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getWorkspaceId() {
        return workspaceId;
    }

    public void setWorkspaceId(Long workspaceId) {
        this.workspaceId = workspaceId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getAuthors() {
        return authors;
    }

    public void setAuthors(String authors) {
        this.authors = authors;
    }

    public Integer getYear() {
        return year;
    }

    public void setYear(Integer year) {
        this.year = year;
    }

    public String getSummary() {
        return summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }
}
