
package com.sharadpal.cloudnotes.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record FirebaseLoginRequest(

        @NotBlank(message = "Firebase ID token is required")
        @Size(max = 10000, message = "Firebase ID token is too long")
        String idToken

) {
}
