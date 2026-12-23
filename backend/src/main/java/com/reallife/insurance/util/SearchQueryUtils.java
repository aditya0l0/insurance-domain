package com.reallife.insurance.util;

public final class SearchQueryUtils {

    public static final int DEFAULT_MAX_SEARCH_LENGTH = 60;

    private SearchQueryUtils() {
    }

    /**
     * Trims, caps to {@code maxLength}, and escapes SQL LIKE wildcard characters
     * ({@code \}, {@code %}, {@code _}) using {@code \} as the escape character.
     *
     * @return escaped search string, or {@code null} when input is null or blank
     */
    public static String escapeLikePattern(String raw, int maxLength) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (trimmed.length() > maxLength) {
            trimmed = trimmed.substring(0, maxLength);
        }
        return trimmed
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }

    public static String escapeLikePattern(String raw) {
        return escapeLikePattern(raw, DEFAULT_MAX_SEARCH_LENGTH);
    }
}
