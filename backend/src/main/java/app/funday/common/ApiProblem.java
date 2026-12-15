package app.funday.common;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

public final class ApiProblem extends RuntimeException {
    private final HttpStatus status;
    private final String code;

    public ApiProblem(HttpStatus status, String code) {
        super(code);
        this.status = status;
        this.code = code;
    }

    public ProblemDetail detail() {
        var problem = ProblemDetail.forStatus(status);
        problem.setTitle(switch (code) {
            case "unauthorized" -> "Sesiunea sau datele de conectare nu sunt valide.";
            case "forbidden" -> "Cererea nu poate fi autorizată.";
            case "rate_limited" -> "Încearcă din nou peste câteva minute.";
            case "invalid_password" -> "Alege o parolă de cel puțin 10 caractere.";
            case "mail_unavailable" -> "Trimiterea mesajelor este momentan indisponibilă.";
            default -> "Cererea nu a putut fi procesată.";
        });
        problem.setProperty("code", code);
        return problem;
    }

    public static ApiProblem invalid() { return new ApiProblem(HttpStatus.BAD_REQUEST, "invalid_request"); }
    public static ApiProblem unauthorized() { return new ApiProblem(HttpStatus.UNAUTHORIZED, "unauthorized"); }
    public static ApiProblem forbidden() { return new ApiProblem(HttpStatus.FORBIDDEN, "forbidden"); }
}
