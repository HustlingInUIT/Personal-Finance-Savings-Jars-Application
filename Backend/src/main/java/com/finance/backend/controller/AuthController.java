package com.finance.backend.controller;

import com.finance.backend.entity.UserAccount;
import com.finance.backend.repository.UserAccountRepository;
import com.finance.backend.security.JwtService;
import com.finance.backend.security.PasswordSecurity;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.finance.backend.entity.Category;
import com.finance.backend.repository.CategoryRepository;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final UserAccountRepository repository;
    private final JwtService jwtService;
    private final CategoryRepository categoryRepository;
    private final Clock clock;

    public AuthController(UserAccountRepository repository, CategoryRepository categoryRepository, JwtService jwtService,
                          Clock clock) {
        this.repository = repository;
        this.categoryRepository = categoryRepository;
        this.jwtService = jwtService;
        this.clock = clock;
    }

    public record RegisterRequest(String username, String password, String fullName, LocalDate birthDate,
                                  String email, String phone, String pincode) {}

    public record LoginRequest(String username, String password) {}

    public record ResetRequest(String username, String pincode, String newPassword) {}

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        if (request == null) return badRequest("Thông tin đăng ký không hợp lệ.");
        String username = normalize(request.username());
        String password = request.password();
        String fullName = normalize(request.fullName());

        if (!username.matches("^[a-zA-Z0-9._-]{3,50}$"))
            return badRequest("Tên đăng nhập gồm 3–50 ký tự chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới.");
        if (password == null || password.length() < 6)
            return badRequest("Mật khẩu cần ít nhất 6 ký tự.");
        if (fullName.isEmpty()) return badRequest("Vui lòng nhập họ tên.");
        if (request.birthDate() == null || request.birthDate().isAfter(LocalDate.now(clock)))
            return badRequest("Ngày sinh không hợp lệ.");
        if (request.pincode() == null || !request.pincode().matches("\\d{4,6}"))
            return badRequest("Mã PIN khôi phục phải gồm 4–6 chữ số.");
        if (repository.existsByUsername(username))
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Tên đăng nhập đã tồn tại."));

        UserAccount user = new UserAccount();
        user.setUsername(username);
        user.setPasswordHash(PasswordSecurity.hash(password));
        user.setFullName(fullName);
        user.setBirthDate(request.birthDate());
        user.setEmail(emptyToNull(request.email()));
        user.setPhone(emptyToNull(request.phone()));
        user.setPincodeHash(PasswordSecurity.hash(request.pincode()));
        repository.save(user);

        // Initialize default categories for the new user
        initializeUserCategories(user);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Đăng ký thành công.",
                "id", user.getId(),
                "username", user.getUsername(),
                "fullName", user.getFullName()
        ));
    }

    private void initializeUserCategories(UserAccount user) {
        categoryRepository.saveAll(java.util.List.of(
                new Category(null, "\u0102n u\u1ED1ng", "\uD83C\uDF5C", "expense", user.getId()),
                new Category(null, "\u0110i l\u1EA1i", "\uD83D\uDEF5", "expense", user.getId()),
                new Category(null, "Mua s\u1EAFm", "\uD83D\uDECD\uFE0F", "expense", user.getId()),
                new Category(null, "Gi\u1EA3i tr\u00ED", "\uD83C\uDFAE", "expense", user.getId()),
                new Category(null, "L\u01B0\u01A1ng", "\uD83D\uDCBC", "income", user.getId()),
                new Category(null, "Th\u01B0\u1EDFng / Th\u00EAm", "\uD83C\uDF81", "income", user.getId())
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        if (request == null) return badRequest("Thông tin đăng nhập không hợp lệ.");
        String username = normalize(request.username());
        var user = repository.findByUsername(username);
        if (user.isEmpty() || !PasswordSecurity.verify(request.password(), user.get().getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Sai tên đăng nhập hoặc mật khẩu."));
        }

        UserAccount account = user.get();
        return ResponseEntity.ok(Map.of(
                "message", "Đăng nhập thành công.",
                "id", account.getId(),
                "username", account.getUsername(),
                "fullName", account.getFullName(),
                "token", jwtService.createToken(account.getId(), account.getUsername())
        ));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> resetPassword(@RequestBody ResetRequest request) {
        if (request == null) return badRequest("Thông tin khôi phục không hợp lệ.");
        var user = repository.findByUsername(normalize(request.username()));
        if (user.isEmpty()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", "Tên đăng nhập hoặc mã PIN không đúng."));
        }

        UserAccount account = user.get();
        if (!PasswordSecurity.verify(request.pincode(), account.getPincodeHash())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", "Tên đăng nhập hoặc mã PIN không đúng."));
        }
        if (request.newPassword() == null || request.newPassword().length() < 6) {
            return badRequest("Mật khẩu mới cần ít nhất 6 ký tự.");
        }

        account.setPasswordHash(PasswordSecurity.hash(request.newPassword()));
        repository.save(account);
        return ResponseEntity.ok(Map.of("message", "Đã cập nhật mật khẩu mới."));
    }

    private ResponseEntity<Map<String, String>> badRequest(String message) {
        return ResponseEntity.badRequest().body(Map.of("message", message));
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim();
    }

    private String emptyToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
