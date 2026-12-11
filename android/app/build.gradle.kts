import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Chiave di caricamento (upload key) per Google Play.
// I dati stanno in android/keystore.properties, che NON va mai caricato su GitHub.
// Vedi android/keystore.properties.example e il LEGGIMI.
val keystorePropsFile = rootProject.file("keystore.properties")
val keystoreProps = Properties().apply {
    if (keystorePropsFile.exists()) keystorePropsFile.inputStream().use { load(it) }
}

android {
    // Spazio dei nomi del codice Kotlin (interno, non visibile agli utenti).
    namespace = "ai.koda.app"
    compileSdk = 36

    defaultConfig {
        // ATTENZIONE: deve restare identico a quello pubblicato su Google Play,
        // altrimenti Play lo considera un'app diversa.
        applicationId = "co.median.android.bnapkra"
        minSdk = 24 // richiesto dalla protezione automatica di Play
        targetSdk = 36
        // Ogni nuova pubblicazione su Play: aumenta versionCode di 1 (l'ultima Median era 5).
        versionCode = 10
        versionName = "1.6"
        manifestPlaceholders["appLabel"] = "Koda"
    }

    signingConfigs {
        if (keystorePropsFile.exists()) {
            create("upload") {
                storeFile = rootProject.file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("upload")
        }
        debug {
            // L'APK di prova si installa accanto all'app di Play senza sostituirla.
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
            manifestPlaceholders["appLabel"] = "Koda (prova)"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    // LiteRT-LM porta la stessa libreria nativa da più dipendenze: se ne tiene una
    packaging {
        jniLibs {
            pickFirsts.add("**/liblitertlm_jni.so")
            useLegacyPackaging = false
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.activity:activity-ktx:1.11.0")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.browser:browser:1.9.0")
    implementation("androidx.core:core-splashscreen:1.0.1")
    // Gemma.AI: modelli linguistici sul telefono (stesso motore di Google AI Edge Gallery)
    implementation("com.google.ai.edge.litertlm:litertlm-android:0.20.1")
    // LiteRT-LM porta una versione vecchia di androidx.fragment: si usa una recente (Activity Result API)
    implementation("androidx.fragment:fragment-ktx:1.8.5")
}
