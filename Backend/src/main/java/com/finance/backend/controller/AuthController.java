package com.finance.backend.controller;

import com.finance.backend.entity.Category;
import com.finance.backend.entity.UserAccount;
import com.finance.backend.repository.BudgetRepository;
import com.finance.backend.repository.CategoryRepository;
import com.finance.backend.repository.JarAllocationRepository;
import com.finance.backend.repository.MonthlyIncomeRepository;
import com.finance.backend.repository.SavingsJarRepository;
import com.finance.backend.repository.TransactionRepository;
import com.finance.backend.repository.UserAccountRepository;
import com.finance.backend.security.JwtService;
import com.finance.backend.security.PasswordSecurity;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final long LOCK_WINDOW_SECONDS = 15 * 60;
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^[0-9+\\-\\s]{8,20}$");

    private record AttemptState(int failures, long lockedUntilEpoch) {}

    private final ConcurrentHashMap<String, AttemptState> attemptBuckets = new ConcurrentHashMap<>();

    private final UserAccountRepository repository;
    private final JwtService jwtService;
    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final BudgetRepository budgetRepository;
    private final SavingsJarRepository savingsJarRepository;
    private final JarAllocationRepository jarAllocationRepository;
    private final MonthlyIncomeRepository monthlyIncomeRepository;
    private final Clock clock;

    public AuthController(UserAccountRepository repository,
                          CategoryRepository categoryRepository,
                          TransactionRepository transactionRepository,
                          BudgetRepository budgetRepository,
                          SavingsJarRepository savingsJarRepository,
                          JarAllocationRepository jarAllocationRepository,
                          MonthlyIncomeRepository monthlyIncomeRepository,
                          JwtService jwtService,
                          Clock clock) {
        this.repository = repository;
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
        this.budgetRepository = budgetRepository;
        this.savingsJarRepository = savingsJarRepository;
        this.jarAllocationRepository = jarAllocationRepository;
        this.monthlyIncomeRepository = monthlyIncomeRepository;
        this.jwtService = jwtService;
        this.clock = clock;
    }

    public record RegisterRequest(String username, String password, String fullName, LocalDate birthDate,
                                  String email, String phone, String pincode) {}

    public record LoginRequest(String username, String password) {}

    public record ResetRequest(String username, String pincode, String newPassword) {}

    public record UpdateProfileRequest(String fullName, LocalDate birthDate, String email, String phone) {}

    public record ChangePasswordRequest(String currentPassword, String newPassword) {}

    public record ChangePinRequest(String currentPassword, String newPin) {}

    public record PasswordConfirmRequest(String currentPassword) {}

    @Transactional
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        if (request == null) return badRequest("Thông tin đăng ký không hợp lệ.");
        String username = normalize(request.username());
        String password = request.password();
        String fullName = normalize(request.fullName());
        String email = emptyToNull(request.email());
        String phone = emptyToNull(request.phone());

        if (!username.matches("^[a-zA-Z0-9._-]{3,50}$"))
            return badRequest("Tên đăng nhập gồm 3–50 ký tự chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới.");
        if (password == null || password.length() < 6)
            return badRequest("Mật khẩu cần ít nhất 6 ký tự.");
        if (password.length() > 128)
            return badRequest("Mật khẩu quá dài (tối đa 128 ký tự).");

        String profileError = validateProfileFields(fullName, request.birthDate(), email, phone);
        if (profileError != null) return badRequest(profileError);

        if (request.pincode() == null || !request.pincode().matches("\\d{4,6}"))
            return badRequest("Mã PIN khôi phục phải gồm 4–6 chữ số.");
        if (repository.existsByUsername(username))
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Tên đăng nhập đã tồn tại."));

        try {
            UserAccount user = new UserAccount();
            user.setUsername(username);
            user.setPasswordHash(PasswordSecurity.hash(password));
            user.setFullName(fullName);
            user.setBirthDate(request.birthDate());
            user.setEmail(email);
            user.setPhone(phone);
            user.setPincodeHash(PasswordSecurity.hash(request.pincode()));
            user.setTokenVersion(0);
            repository.save(user);

            initializeUserCategories(user);

            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "message", "Đăng ký thành công.",
                    "id", user.getId(),
                    "username", user.getUsername(),
                    "fullName", user.getFullName()
            ));
        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", "Tên đăng nhập đã tồn tại."));
        }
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
        String attemptKey = "login:" + username.toLowerCase(Locale.ROOT);
        ResponseEntity<?> locked = checkLockout(attemptKey);
        if (locked != null) return locked;

        var user = repository.findByUsername(username);
        if (user.isEmpty() || !PasswordSecurity.verify(request.password(), user.get().getPasswordHash())) {
            recordFailure(attemptKey);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Sai tên đăng nhập hoặc mật khẩu."));
        }

        clearFailures(attemptKey);
        UserAccount account = user.get();
        int version = currentTokenVersion(account);
        return ResponseEntity.ok(Map.of(
                "message", "Đăng nhập thành công.",
                "id", account.getId(),
                "username", account.getUsername(),
                "fullName", account.getFullName(),
                "token", jwtService.createToken(account.getId(), account.getUsername(), version)
        ));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> resetPassword(@RequestBody ResetRequest request) {
        if (request == null) return badRequest("Thông tin khôi phục không hợp lệ.");
        String username = normalize(request.username());
        if (username.isEmpty()) return badRequest("Vui lòng nhập tên đăng nhập.");

        String attemptKey = "reset:" + username.toLowerCase(Locale.ROOT);
        ResponseEntity<?> locked = checkLockout(attemptKey);
        if (locked != null) return locked;

        var user = repository.findByUsername(username);
        if (user.isEmpty() || !PasswordSecurity.verify(request.pincode(), user.get().getPincodeHash())) {
            recordFailure(attemptKey);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Tên đăng nhập hoặc mã PIN không đúng."));
        }
        if (request.newPassword() == null || request.newPassword().length() < 6) {
            return badRequest("Mật khẩu mới cần ít nhất 6 ký tự.");
        }
        if (request.newPassword().length() > 128) {
            return badRequest("Mật khẩu mới quá dài (tối đa 128 ký tự).");
        }

        clearFailures(attemptKey);
        UserAccount account = user.get();
        account.setPasswordHash(PasswordSecurity.hash(request.newPassword()));
        // Vô hiệu hóa toàn bộ token cũ sau khi khôi phục mật khẩu
        account.setTokenVersion(currentTokenVersion(account) + 1);
        repository.save(account);
        return ResponseEntity.ok(Map.of("message", "Đã cập nhật mật khẩu mới. Vui lòng đăng nhập lại."));
    }

    @GetMapping("/me")
    public ResponseEntity<?> getProfile(HttpServletRequest request) {
        UserAccount account = authenticatedUser(request);
        return ResponseEntity.ok(toProfileMap(account));
    }

    @PutMapping("/me")
    public ResponseEntity<?> updateProfile(@RequestBody UpdateProfileRequest body, HttpServletRequest request) {
        if (body == null) return badRequest("Thông tin cập nhật không hợp lệ.");
        UserAccount account = authenticatedUser(request);
        String fullName = normalize(body.fullName());
        String email = emptyToNull(body.email());
        String phone = emptyToNull(body.phone());

        String profileError = validateProfileFields(fullName, body.birthDate(), email, phone);
        if (profileError != null) return badRequest(profileError);

        account.setFullName(fullName);
        account.setBirthDate(body.birthDate());
        account.setEmail(email);
        account.setPhone(phone);
        repository.save(account);

        Map<String, Object> response = new HashMap<>(toProfileMap(account));
        response.put("message", "Đã cập nhật hồ sơ cá nhân.");
        return ResponseEntity.ok(response);
    }

    @PutMapping("/me/password")
    public ResponseEntity<?> changePassword(@RequestBody ChangePasswordRequest body, HttpServletRequest request) {
        if (body == null) return badRequest("Thông tin đổi mật khẩu không hợp lệ.");
        UserAccount account = authenticatedUser(request);

        if (!PasswordSecurity.verify(body.currentPassword(), account.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Mật khẩu hiện tại không đúng."));
        }
        if (body.newPassword() == null || body.newPassword().length() < 6) {
            return badRequest("Mật khẩu mới cần ít nhất 6 ký tự.");
        }
        if (body.newPassword().length() > 128) {
            return badRequest("Mật khẩu mới quá dài (tối đa 128 ký tự).");
        }
        if (body.newPassword().equals(body.currentPassword())) {
            return badRequest("Mật khẩu mới cần khác mật khẩu hiện tại.");
        }

        int nextVersion = currentTokenVersion(account) + 1;
        account.setPasswordHash(PasswordSecurity.hash(body.newPassword()));
        account.setTokenVersion(nextVersion);
        repository.save(account);

        // Cấp token mới cho phiên hiện tại; mọi thiết bị/phiên cũ khác sẽ bị đăng xuất
        String freshToken = jwtService.createToken(account.getId(), account.getUsername(), nextVersion);
        return ResponseEntity.ok(Map.of(
                "message", "Đã đổi mật khẩu thành công. Các phiên đăng nhập cũ đã bị vô hiệu hóa.",
                "token", freshToken
        ));
    }

    @PutMapping("/me/pin")
    public ResponseEntity<?> changePin(@RequestBody ChangePinRequest body, HttpServletRequest request) {
        if (body == null) return badRequest("Thông tin đổi mã PIN không hợp lệ.");
        UserAccount account = authenticatedUser(request);

        if (!PasswordSecurity.verify(body.currentPassword(), account.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Mật khẩu hiện tại không đúng."));
        }
        if (body.newPin() == null || !body.newPin().matches("\\d{4,6}")) {
            return badRequest("Mã PIN mới phải gồm 4–6 chữ số.");
        }

        account.setPincodeHash(PasswordSecurity.hash(body.newPin()));
        repository.save(account);
        return ResponseEntity.ok(Map.of("message", "Đã cập nhật mã PIN khôi phục mới."));
    }

    @Transactional
    @PostMapping("/me/reset-data")
    public ResponseEntity<?> resetUserData(@RequestBody PasswordConfirmRequest body, HttpServletRequest request) {
        if (body == null || body.currentPassword() == null || body.currentPassword().isEmpty()) {
            return badRequest("Vui lòng nhập mật khẩu hiện tại để xác nhận.");
        }
        UserAccount account = authenticatedUser(request);
        if (!PasswordSecurity.verify(body.currentPassword(), account.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Mật khẩu hiện tại không đúng."));
        }

        Long userId = account.getId();
        jarAllocationRepository.deleteByUserId(userId);
        transactionRepository.deleteByUserId(userId);
        budgetRepository.deleteByUserId(userId);
        savingsJarRepository.deleteByUserId(userId);
        monthlyIncomeRepository.deleteByUserId(userId);

        return ResponseEntity.ok(Map.of("message", "Đã đặt lại toàn bộ giao dịch, ngân sách và hũ tiết kiệm."));
    }

    @Transactional
    @DeleteMapping("/me")
    public ResponseEntity<?> deleteAccount(@RequestBody PasswordConfirmRequest body, HttpServletRequest request) {
        if (body == null || body.currentPassword() == null || body.currentPassword().isEmpty()) {
            return badRequest("Vui lòng nhập mật khẩu hiện tại để xác nhận xóa tài khoản.");
        }
        UserAccount account = authenticatedUser(request);
        if (!PasswordSecurity.verify(body.currentPassword(), account.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Mật khẩu hiện tại không đúng."));
        }

        Long userId = account.getId();
        jarAllocationRepository.deleteByUserId(userId);
        transactionRepository.deleteByUserId(userId);
        budgetRepository.deleteByUserId(userId);
        savingsJarRepository.deleteByUserId(userId);
        monthlyIncomeRepository.deleteByUserId(userId);
        categoryRepository.deleteByUserId(userId);
        repository.delete(account);

        return ResponseEntity.ok(Map.of("message", "Đã xóa tài khoản và toàn bộ dữ liệu liên quan."));
    }

    private String validateProfileFields(String fullName, LocalDate birthDate, String email, String phone) {
        if (fullName.isEmpty()) return "Vui lòng nhập họ tên.";
        if (fullName.length() > 100) return "Họ tên tối đa 100 ký tự.";
        if (birthDate == null || birthDate.isAfter(LocalDate.now(clock)) || birthDate.isBefore(LocalDate.of(1900, 1, 1))) {
            return "Ngày sinh không hợp lệ.";
        }
        if (email != null) {
            if (email.length() > 150) return "Email tối đa 150 ký tự.";
            if (!EMAIL_PATTERN.matcher(email).matches()) return "Email không đúng định dạng.";
        }
        if (phone != null) {
            if (phone.length() > 20 || !PHONE_PATTERN.matcher(phone).matches()) {
                return "Số điện thoại không hợp lệ (8–20 ký tự số).";
            }
        }
        return null;
    }

    private Map<String, Object> toProfileMap(UserAccount account) {
        Map<String, Object> profile = new HashMap<>();
        profile.put("id", account.getId());
        profile.put("username", account.getUsername());
        profile.put("fullName", account.getFullName());
        profile.put("birthDate", account.getBirthDate());
        profile.put("email", account.getEmail());
        profile.put("phone", account.getPhone());
        return profile;
    }

    private ResponseEntity<?> checkLockout(String key) {
        AttemptState state = attemptBuckets.get(key);
        if (state == null) return null;
        long now = Instant.now(clock).getEpochSecond();
        if (state.lockedUntilEpoch() > now) {
            long minutesLeft = Math.max(1, (state.lockedUntilEpoch() - now + 59) / 60);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Bạn đã thử sai quá nhiều lần. Vui lòng thử lại sau " + minutesLeft + " phút."));
        }
        return null;
    }

    private void recordFailure(String key) {
        long now = Instant.now(clock).getEpochSecond();
        attemptBuckets.compute(key, (k, existing) -> {
            int failures = (existing == null || existing.lockedUntilEpoch() > 0 && existing.lockedUntilEpoch() <= now)
                    ? 1
                    : existing.failures() + 1;
            long lockedUntil = failures >= MAX_FAILED_ATTEMPTS ? now + LOCK_WINDOW_SECONDS : 0;
            return new AttemptState(failures, lockedUntil);
        });
    }

    private void clearFailures(String key) {
        attemptBuckets.remove(key);
    }

    private int currentTokenVersion(UserAccount account) {
        return account.getTokenVersion() == null ? 0 : account.getTokenVersion();
    }

    private UserAccount authenticatedUser(HttpServletRequest request) {
        Object value = request.getAttribute("authenticatedUserId");
        if (value == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        return repository.findById((Long) value)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại."));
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
