package com.workspan.workspanbackend.config;

import io.minio.BucketExistsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class MinioConfiguration {
    @Bean
    MinioClient minioClient(@Value("${workspan.storage.endpoint}") String endpoint,
                            @Value("${workspan.storage.access-key}") String accessKey,
                            @Value("${workspan.storage.secret-key}") String secretKey) {
        return MinioClient.builder().endpoint(endpoint).credentials(accessKey, secretKey).build();
    }

    @Bean
    ApplicationRunner ensureAttachmentBucket(MinioClient client,
                                              @Value("${workspan.attachments.bucket}") String bucket) {
        return args -> {
            try {
                if (!client.bucketExists(BucketExistsArgs.builder().bucket(bucket).build()))
                    client.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
            } catch (Exception error) {
                throw new IllegalStateException("Unable to initialize the Workspan attachment bucket", error);
            }
        };
    }
}
