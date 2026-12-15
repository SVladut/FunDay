package app.funday.user;

public record AccountProfile(String id, String email, String timezone, boolean emailVerified, boolean demo) {}
