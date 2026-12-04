package com.papercollider.controller;

import com.papercollider.model.Paper;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@CrossOrigin(origins = "http://localhost:5173")
public class PaperController {
    @GetMapping("/api/papers")
    public List<Paper> getPapers() {
        return List.of(
                new Paper(1, "The Impact of AI on Developer Productivity: Evidence from GitHub Copilot",
                        "Peng et al.", 2023, "受试者完成编程任务的平均耗时缩短 55.8%（55.8% faster）。"),
                new Paper(2, "Measuring the Impact of Early-2025 AI on Experienced Open-Source Developer Productivity",
                        "METR", 2025, "资深开发者在自有高熟悉度仓库中的任务完成耗时增加 19%（19% longer completion time）。")
        );
    }
}
