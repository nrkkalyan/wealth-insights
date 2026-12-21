package com.omega.insights.access;

import com.omega.insights.user.DashboardService;
import com.omega.insights.user.UserDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Signing in and out. With omega.auth.mode=login a user signs in with their user id alone; with token (the ninaa
 * profile) the single sign-on's token says who they are, and {@link #signIn} is refused. {@link #current} answers in
 * both.
 */
@RestController
@RequestMapping("/api/session")
public class SessionController {

    private final CurrentUser currentUser;
    private final DashboardService users;

    public SessionController(CurrentUser currentUser, DashboardService users) {
        this.currentUser = currentUser;
        this.users = users;
    }

    public record SignInRequest(@NotBlank @Size(max = 40) String userId) {}

    /** Who is signed in; 401 when nobody is. */
    @GetMapping
    public UserDto current() {
        return users.profile(currentUser.require());
    }

    @PostMapping
    public UserDto signIn(@Valid @RequestBody SignInRequest request) {
        if (currentUser.tokenSignIn()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Signing in with a user id is off here: sign-in is through the single sign-on");
        }
        String userId = request.userId().strip();
        if (!currentUser.exists(userId)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user id: " + userId);
        }
        currentUser.signIn(userId);
        return users.profile(userId);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void signOut() {
        currentUser.signOut();
    }
}
