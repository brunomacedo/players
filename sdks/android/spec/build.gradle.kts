plugins {
    kotlin("jvm")
    kotlin("plugin.serialization")
}

// Bytecode Java 17 (mínimo do Android Gradle Plugin), compilado por qualquer JDK >= 17.
java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}
kotlin {
    compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) }
}

dependencies {
    api("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.1")
    testImplementation(kotlin("test"))
    testImplementation("org.junit.jupiter:junit-jupiter:5.12.2")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

// A spec do monorepo (pasta /spec) entra no jar como recurso "players-spec/".
// Nunca copie a spec à mão: ela tem uma fonte só.
val specDir = rootDir.resolve("../../spec")
sourceSets.main {
    resources.srcDir(layout.buildDirectory.dir("generated/spec-resources"))
}
val copySpec by tasks.registering(Sync::class) {
    // Mídias de teste (fixtures) ficam fora do AAR: só os testes usam.
    // Fontes (assets/) entram no AAR como assets Android pelo módulo :player.
    from(specDir) { exclude("conformance/**", "fixtures/**", "assets/**", "README.md") }
    into(layout.buildDirectory.dir("generated/spec-resources/players-spec"))
}
tasks.processResources { dependsOn(copySpec) }

tasks.test {
    useJUnitPlatform()
    systemProperty("players.specDir", specDir.absolutePath)
    inputs.dir(specDir)
}
