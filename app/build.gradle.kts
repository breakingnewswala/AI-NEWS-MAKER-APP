import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.google.services)
}


android {
    namespace = "com.example"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.aistudio.ainewsmaker.hzwptx"
        minSdk = 24
        targetSdk = 36
        versionCode = 28
        versionName = "28.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        create("release") {
            val propsFile = rootProject.file("signing/keystore.properties")
            val props = Properties()
            if (propsFile.exists()) {
                propsFile.inputStream().use { stream -> props.load(stream) }
            }
            val keystorePath = System.getenv("KEYSTORE_PATH")?.takeIf { it.isNotBlank() }
                ?: props.getProperty("storeFile")?.trim()
            val resolvedKeystore = listOfNotNull(
                keystorePath?.let { path -> file(path) },
                keystorePath?.let { path -> rootProject.file(path) },
                keystorePath?.let { path -> propsFile.parentFile.resolve(path) },
                rootProject.file("signing/upload-keystore.jks")
            ).firstOrNull { it.exists() && it.isFile }
            if (resolvedKeystore != null) {
                println("Release signing configured with keystore: ${resolvedKeystore.canonicalPath}")
                storeFile = resolvedKeystore
                storePassword = System.getenv("STORE_PASSWORD")?.takeIf { it.isNotBlank() } ?: props.getProperty("storePassword")?.trim()
                keyAlias = System.getenv("KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: props.getProperty("keyAlias")?.trim() ?: "upload"
                keyPassword = System.getenv("KEY_PASSWORD")?.takeIf { it.isNotBlank() } ?: props.getProperty("keyPassword")?.trim()
            } else {
                val rootKeystore = file("${rootDir}/debug.keystore")
                val userKeystore = file("${System.getProperty("user.home")}/.android/debug.keystore")
                storeFile = if (rootKeystore.exists()) rootKeystore else userKeystore
                storePassword = "android"
                keyAlias = "androiddebugkey"
                keyPassword = "android"
            }
        }
        create("debugConfig") {
            val rootKeystore = file("${rootDir}/debug.keystore")
            val userKeystore = file("${System.getProperty("user.home")}/.android/debug.keystore")
            storeFile = if (rootKeystore.exists()) rootKeystore else userKeystore
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("debugConfig")
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            ndk {
                debugSymbolLevel = "SYMBOL_TABLE"
            }
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}


dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons.extended)
    implementation(libs.coil.compose)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.androidx.room.ktx)
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.credentials)
    implementation(libs.androidx.credentials.play.services)
    implementation(libs.googleid)
    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.firestore)
    implementation(libs.firebase.auth)
    implementation("com.google.firebase:firebase-messaging")
    implementation(libs.firebase.ai)
    implementation(libs.firebase.appcheck.recaptcha)
    implementation(libs.firebase.appcheck.playintegrity)
    implementation(libs.firebase.appcheck.debug)

    debugImplementation(libs.androidx.compose.ui.tooling)
}
