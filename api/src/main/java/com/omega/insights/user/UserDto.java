package com.omega.insights.user;

/**
 * A user as the page sees them.
 *
 * @param role             their job, shown under their name (it also picks their default widgets)
 * @param accessRole       what they may do: an access_role code (admin, business)
 * @param accessRoleLabel  how the page names the access role
 * @param canManageWidgets whether they may manage widgets here: their access role allows it and widget admin is on
 */
public record UserDto(String id, String name, String role, String initials, String accessRole,
                      String accessRoleLabel, boolean canManageWidgets) {}
