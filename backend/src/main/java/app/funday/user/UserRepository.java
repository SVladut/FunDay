package app.funday.user;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface UserRepository extends JpaRepository<QuestUser, String> {
    Optional<QuestUser> findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from QuestUser u where u.id = :id")
    Optional<QuestUser> lockById(String id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from QuestUser u where u.email = :email")
    Optional<QuestUser> lockByEmail(String email);
}
