package com.omega.insights.user;

public record UserDto(String id, String name, String role, String initials) {

    static UserDto of(AppUser u) {
        return new UserDto(u.getId(), u.getName(), u.getRole(), u.getInitials());
    }
}
