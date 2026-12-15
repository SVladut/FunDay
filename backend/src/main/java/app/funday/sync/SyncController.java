package app.funday.sync;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class SyncController {
    private final SyncService sync;

    SyncController(SyncService sync) { this.sync = sync; }

    @GetMapping("/sync")
    SyncService.Page pull(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "0") @Min(0) long cursor) {
        return sync.sync(jwt.getSubject(), new SyncService.SyncRequest(cursor, List.of()));
    }

    @PostMapping("/sync")
    SyncService.Page push(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SyncService.SyncRequest request) {
        return sync.sync(jwt.getSubject(), request);
    }

}
