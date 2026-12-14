plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Versão única do monorepo: lida do package.json da raiz (lockstep).
val playersVersion: String = Regex("\"version\"\\s*:\\s*\"([^\"]+)\"")
    .find(rootDir.resolve("../../package.json").readText())!!.groupValues[1]
val (major, minor, patch) = playersVersion.split("-")[0].split(".").map { it.toInt() }

android {
    namespace = "com.example.players"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.example.players"
        minSdk = 24
        targetSdk = 35
        versionName = playersVersion
        versionCode = major * 10000 + minor * 100 + patch
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
}
