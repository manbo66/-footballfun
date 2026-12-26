plugins {
    id("com.android.application")
}

android {
    namespace = "com.doge.footballhub"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.doge.footballhub"
        minSdk = 28
        targetSdk = 37
        versionCode = 5
        versionName = "0.4.0"
    }
    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.18.0")
}
