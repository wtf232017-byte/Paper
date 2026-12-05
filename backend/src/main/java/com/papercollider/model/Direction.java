package com.papercollider.model;

import java.util.Locale;

public enum Direction {
    INCREASE, DECREASE, NO_CHANGE, UNKNOWN;

    public static Direction parse(String value) {
        if (value == null || value.isBlank()) {
            return UNKNOWN;
        }
        try {
            return valueOf(value.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ignored) {
            return UNKNOWN;
        }
    }
}
