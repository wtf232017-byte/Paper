package com.papercollider.extractor;

public record CandidateClaim(String independentVariable, String dependentVariable, String metric,
                             String effectText, String direction, String scopeTags,
                             Long evidenceSpanId, String verbatimQuote) {}
