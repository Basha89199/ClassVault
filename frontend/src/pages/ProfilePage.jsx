import { useRef, useState } from "react";
import { LogOut, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

import PageHeading from "../components/PageHeading.jsx";
import { Notice } from "../components/Feedback.jsx";
import UserAvatar from "../components/UserAvatar.jsx";
import { getErrorMessage } from "../services/api.js";
import { useAuth } from "../services/auth.jsx";
import { getDisplayName, removeProfilePicture, uploadProfilePicture } from "../services/library.js";
import { compressProfilePicture } from "../services/profileImage.js";

export default function ProfilePage() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const pictureInput = useRef(null);
  const cameraInput = useRef(null);
  const displayName = getDisplayName(user);
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [photoAction, setPhotoAction] = useState("");

  function signOut() {
    logout();
    navigate("/login", { replace: true });
  }

  async function handlePictureChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setPhotoError("");
    setPhotoMessage("");
    setPhotoAction("uploading");

    let compressedFile;
    try {
      compressedFile = await compressProfilePicture(file);
    } catch (error) {
      setPhotoError(error.message || "The image could not be compressed to 4 KB.");
      setPhotoAction("");
      return;
    }

    try {
      const profile = await uploadProfilePicture(compressedFile);
      updateUser(profile);
      setPhotoMessage("Your profile picture has been updated.");
    } catch (error) {
      setPhotoError(getErrorMessage(error, "Your profile picture could not be updated."));
    } finally {
      setPhotoAction("");
    }
  }

  async function handleRemovePicture() {
    setPhotoError("");
    setPhotoMessage("");
    setPhotoAction("removing");

    try {
      const profile = await removeProfilePicture();
      updateUser(profile);
      setPhotoMessage("Your profile picture has been removed.");
    } catch (error) {
      setPhotoError(getErrorMessage(error, "Your profile picture could not be removed."));
    } finally {
      setPhotoAction("");
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="YOUR ACCOUNT"
        title="Student profile"
        description="Your ClassVault account information."
      />
      <section className="profile-card">
        <div className="profile-card__cover">
          <span className="profile-card__badge"><ShieldCheck size={14} /> COLLEGE COMMUNITY</span>
        </div>
        <div className="profile-card__body">
          <UserAvatar user={user} className="avatar--large" />
          <div className="profile-card__heading">
            <h2>{displayName}</h2>
            <span>Student account</span>
          </div>
          <section className="profile-picture-controls" aria-label="Profile picture">
            <div>
              <h3>Profile picture</h3>
              <p>JPG, JPEG, or PNG. Images are compressed to 4 KB or less.</p>
            </div>
            <div className="profile-picture-controls__buttons">
              <input
                ref={pictureInput}
                className="visually-hidden"
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                onChange={handlePictureChange}
                aria-label="Choose a profile picture"
              />
              <input
                ref={cameraInput}
                className="visually-hidden"
                type="file"
                accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                capture="user"
                onChange={handlePictureChange}
                aria-label="Take a selfie for your profile picture"
              />
              <button
                className="button button--secondary"
                type="button"
                onClick={() => pictureInput.current?.click()}
                disabled={Boolean(photoAction)}
              >
                Upload picture
              </button>
              <button
                className="button button--secondary"
                type="button"
                onClick={() => cameraInput.current?.click()}
                disabled={Boolean(photoAction)}
              >
                Take a selfie
              </button>
              {user?.profile_picture && (
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={handleRemovePicture}
                  disabled={Boolean(photoAction)}
                >
                  {photoAction === "removing" ? "Removing…" : "Remove"}
                </button>
              )}
            </div>
            {photoAction === "uploading" && <span className="field__hint">Compressing and saving image…</span>}
            {photoError && <Notice>{photoError}</Notice>}
            {photoMessage && <Notice kind="success">{photoMessage}</Notice>}
          </section>
          <div className="profile-details">
            <div><span className="profile-details__icon"><UserRound size={17} /></span><span><small>Name</small><strong>{displayName}</strong></span></div>
            <div><span className="profile-details__icon"><Mail size={17} /></span><span><small>Email address</small><strong>{user?.email || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Roll number</small><strong>{user?.roll_number || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Year</small><strong>{user?.year || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Section</small><strong>{user?.section || "Not provided"}</strong></span></div>
            <div><span className="profile-details__icon"><ShieldCheck size={17} /></span><span><small>Admission year</small><strong>{user?.admission_year || "Not provided"}</strong></span></div>
          </div>
          <div className="profile-card__actions">
            <p>For other account changes, please contact your ClassVault administrator.</p>
            <button className="button button--secondary" type="button" onClick={signOut}><LogOut size={15} /> Sign out</button>
          </div>
        </div>
      </section>
    </>
  );
}
