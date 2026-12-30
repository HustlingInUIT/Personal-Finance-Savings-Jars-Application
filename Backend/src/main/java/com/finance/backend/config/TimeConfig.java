package com.finance.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * Múi giờ nghiệp vụ của ứng dụng (mặc định Asia/Ho_Chi_Minh).
 * Dùng Clock này thay cho LocalDate.now()/YearMonth.now() để "hôm nay" và
 * "tháng này" không phụ thuộc múi giờ của máy chủ (VD: server chạy UTC).
 */
@Configuration
public class TimeConfig {
    @Bean
    public Clock appClock(@Value("${app.timezone:Asia/Ho_Chi_Minh}") String timezone) {
        return Clock.system(ZoneId.of(timezone));
    }
}
