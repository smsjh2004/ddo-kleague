package expo.modules.playupdate

import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PlayUpdateModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PlayUpdate")

    // The version code waiting on Google Play for this phone, or 0 when there is
    // none. Also 0 when Play cannot say (installed from an APK, no Play Store).
    AsyncFunction("newVersion") { promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      AppUpdateManagerFactory.create(context).appUpdateInfo
        .addOnSuccessListener { info ->
          val waiting = info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE
          promise.resolve(if (waiting) info.availableVersionCode() else 0)
        }
        .addOnFailureListener { promise.resolve(0) }
    }
  }
}
