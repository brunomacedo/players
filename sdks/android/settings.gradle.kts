pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
    // Versões dos plugins num lugar só; cada módulo aplica só o que usa.
    plugins {
        kotlin("jvm") version "2.1.20"
        kotlin("android") version "2.1.20"
        kotlin("plugin.serialization") version "2.1.20"
        kotlin("plugin.compose") version "2.1.20"
        id("com.android.library") version "8.9.1"
        id("com.android.application") version "8.9.1"
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "players-android"

// :spec é JVM puro (roda em qualquer máquina). Os módulos Android precisam do Android SDK;
// defina PLAYERS_JVM_ONLY=1 para compilar só o :spec (ex.: ambiente sem Android SDK).
include(":spec")
if (System.getenv("PLAYERS_JVM_ONLY") != "1") {
    include(":player", ":sample")
}
