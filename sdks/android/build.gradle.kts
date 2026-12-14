// Versão única (lockstep): lida do package.json da raiz do monorepo.
val playersVersion: String = Regex("\"version\"\\s*:\\s*\"([^\"]+)\"")
    .find(rootDir.resolve("../../package.json").readText())!!.groupValues[1]

allprojects {
    group = "com.players"
    version = playersVersion
}
