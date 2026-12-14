plugins {
    id("com.android.application")
    kotlin("android")
    kotlin("plugin.compose")
}

android {
    namespace = "com.players.sample"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.players.sample"
        minSdk = 24
        targetSdk = 35
        // Versão única do monorepo (lockstep).
        val (major, minor, patch) = project.version.toString().substringBefore('-').split(".").map { it.toInt() }
        versionName = project.version.toString()
        versionCode = major * 10000 + minor * 100 + patch
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true }
}

dependencies {
    implementation(project(":player"))
    implementation(platform("androidx.compose:compose-bom:2025.04.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.activity:activity-compose:1.10.1")
}
